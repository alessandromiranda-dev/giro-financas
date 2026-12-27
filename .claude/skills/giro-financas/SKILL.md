---
name: giro-financas
description: "Use quando o Alessandro falar do Giro, do app de finanças pessoais dele, de lançamentos, dívidas, sobras, metas, trilha de investimentos, SPC/Serasa ou guia jurídico no app, ou de instalar, publicar, atualizar, gerar APK, testar no navegador, estudar como o app foi feito (recriar do zero) ou mexer no código do repositório alessandromiranda-dev/giro-financas."
---

# Giro: app de finanças pessoais (Alessandro)

Responda sempre em português do Brasil, de forma curta e sem jargão. Ele é estudante de programação, costuma ler pelo celular e prefere que **eu faça por ele** (merge, publicação etc.) a receber instruções técnicas. Quando ele precisar fazer algo, dê passos numerados, dizendo onde clicar.

## Links
- App publicado (PWA): https://alessandromiranda-dev.github.io/giro-financas/
- APK Android (link fixo, sempre a última versão): https://github.com/alessandromiranda-dev/giro-financas/releases/download/android-latest/giro.apk
- Repositório: https://github.com/alessandromiranda-dev/giro-financas (público, branch principal **`master`**)
- Programa para Windows (link fixo, última versão): https://github.com/alessandromiranda-dev/giro-financas/releases/download/windows-latest/Giro-Instalador.exe
- **No computador, sem servidor:** `npm run build:computador` gera `dist-computador/`; abra o `Giro.html` com dois cliques. Se houver um `dados.js` ao lado (uma foto da sincronização em `window.GIRO_DADOS`), o app junta com o que já tem ao abrir (`src/entrada.ts`; vence a mudança mais recente). **Nunca commite o `dados.js`**: ele tem dados financeiros.
- **Receber dados de um arquivo** (Backup, `src/entrada.ts`): junta um `dados.json` sem apagar nada; no computador, o arquivo fica ligado e é relido ao abrir. No programa de Windows vale nos dois sentidos: o app também grava no arquivo o que mudou nele ou chegou da nuvem. A sincronização leva para o celular.
- Passo a passo para ele: `docs/PASSO-A-PASSO.md`

## Mudança de nome do repositório (dez/2026)
A conta do GitHub mudou de `cabousb` para **`alessandromiranda-dev`**. O endereço antigo `github.com/cabousb/hello-world` redireciona para o novo, mas:
- o site passa a ser `https://alessandromiranda-dev.github.io/giro-financas/`. O `cabousb.github.io` antigo **não redireciona**. Quem instalou o PWA pelo link antigo deve fazer **Backup → Exportar** nele, instalar pelo link novo e **Importar**;
- uma sessão do Claude ligada ao nome antigo não consegue usar `gh api` (403). Trabalhe em sessões ou projetos ligados a `alessandromiranda-dev/giro-financas`;
- **não mude** o `appId`/`applicationId` `io.github.cabousb.giro` (`capacitor.config.ts`, `android/app/build.gradle`). Ele é a identidade do APK; trocar faz o Android tratar como outro app e perder a atualização por cima.

## Repositório separado (dez/2026)
Em 10/12/2026 o Giro saiu do `hello-world` (que ficou **privado**, sem site) para este repositório público `giro-financas`, com o site em `.../giro-financas/`. Os números de PR do histórico abaixo são do `hello-world`; a versão com Ajustes, segurança e nuvem (PRs 31–37 de lá) foi trazida para cá em 14/12. O IndexedDB se chama `giro-financas` e fica no mesmo domínio `alessandromiranda-dev.github.io`, então os dados de quem usava o endereço antigo continuam aparecendo no novo. No Google Cloud, a origem autorizada é só o domínio, sem caminho.

## Onde o trabalho continua
Desde dez/2026 o Giro segue num **Projeto do Claude Code** só dele, ligado a este repositório. As instruções do projeto pedem para usar esta skill antes de qualquer tarefa. As conversas antigas podem ter sido apagadas: a fonte de verdade é o repositório (código, esta skill e `docs/PASSO-A-PASSO.md`).

## Histórico (PRs na master)
| PRs | O que entrou |
|---|---|
| #1 | App inicial (lançamentos, painel, dívidas, sobras, SPC/Serasa, guia jurídico, backup), PWA e GitHub Pages pela branch `gh-pages` |
| #2–#3 | Dependências sem vulnerabilidades; páginas sob demanda (`React.lazy`) |
| #4–#5 | Visual de app de banco (abas, +, painel deslizante) e modo escuro |
| #6–#7 | Metas (Dexie v2) e trilha Investir (BCB/brapi, travas, quiz); atualização ao voltar para a tela |
| #8 | APK Android com Capacitor, release `android-latest` |
| #9–#10 | Esta skill, passo a passo, guia recriar-do-zero e scripts de verificação |
| #11 | Importar extrato OFX/CSV (`src/domain/extrato.ts`, rota `/importar`) |
| #12–#26 | Radar de Confluências (`sinais/`) e Arena de Estratégias (`arena/`, Deriv): apps de trading no mesmo site |
| #27 | Override `tar ^8` no `@capacitor/cli` (alertas do Dependabot) |
| #29 | **Radar e Arena removidos (descontinuados).** Não recrie sem ele pedir. Sobrou o `navigateFallbackDenylist` de `sinais/` e `arena/` no `vite.config.ts`: inofensivo, pode sair numa limpeza |
| #30 | Passo a passo e skill atualizados para o Projeto do Claude Code e para o nome novo do repositório |
| #31–#32 | Tela **Ajustes** (`/ajustes`) e **`src/plataforma.ts`**; plugins `@capacitor/app`, `filesystem` e `share` (linha 8, igual ao core); backup no APK pela janela de compartilhar; botão voltar do Android; seta ← no topo |
| #33 | **Segurança:** trava com PIN (e digital no Android), backup com senha (AES-GCM), modo discreto |
| último | **Sincronização na nuvem** (Google Drive `appDataFolder`), Dexie v3 com `uid`/`atualizadoEm` e exclusões |

## Mapa da skill
| Arquivo | Quando ler |
|---|---|
| `references/verificacao.md` | Antes de abrir PR ou quando ele perguntar se está funcionando: como testar tudo e conferir site e APK no ar |
| `references/recriar-do-zero.md` | Quando ele quiser estudar ou entender como algo foi feito; guia por etapas, com comandos, arquivos e exercícios |
| `scripts/verificar.sh` | Roda testes, builds e todas as baterias no navegador e diz o que falhou |
| `scripts/*.cjs` | Baterias e prints com Playwright (dados de exemplo inclusos); `simular-atualizacao.sh`; `cert-apk.py` |

## O que o app faz (telas e rotas, com HashRouter)
| Rota | Tela | Função |
|---|---|---|
| `/` | Início | Cartão com a sobra do mês, dicas, gastos por categoria, últimos lançamentos, metas, atalho da trilha |
| `/lancamentos` | Lançamentos | Receitas e despesas por mês, filtro, recorrentes; botão **+** abre o lançamento rápido em qualquer tela |
| `/dividas` | Dívidas | Ordem de pagamento (avalanche ou bola de neve) e simulação de quitação |
| `/contas` | Contas | Saldo de cada banco, da carteira e do que está guardado; os lançamentos feitos numa conta mudam o saldo sozinhos |
| `/importar` | Importar extrato | Lê OFX ou CSV do banco no próprio aparelho, sugere categorias, desmarca repetidos e o pagamento da fatura, importa os marcados |
| `/metas` | Metas | Objetivos com valor-alvo e prazo; guardar e retirar dinheiro; quanto guardar por mês |
| `/investir` | Investir | Trilha de 4 níveis com travas e quiz, mais as taxas do dia (BCB) e cotações (brapi) |
| `/insights` | Sobras | Onde aplicar a sobra e reserva de emergência (anel de progresso) |
| `/pendencias` | SPC/Serasa | Links oficiais, registro manual das pendências, alerta de 5 anos, lembrete de reconsulta |
| `/juridico` | Guia jurídico | 4 situações, direitos, canais e modelo de carta de reclamação |
| `/backup` | Backup | Exportar e importar JSON, status do armazenamento persistente (só no navegador) |
| `/ajustes` | Ajustes | Aparência, fazer backup, links do site e do APK, plataforma e versão do app |

Navegação: no celular, abas embaixo (Início, Lançamentos, Dívidas, Mais) com o **+** no centro, e seta **←** no topo das telas que não são abas (volta no histórico do app ou vai ao Início); no computador, menu lateral (`src/components/Layout.tsx`). Tem modo escuro (Claro/Escuro/Automático) em `src/components/Tema.tsx`.

## Arquitetura
- **Stack:** React 18 + TypeScript + Vite 8, Tailwind 3 (cores por variáveis CSS, incluindo `superficie`, para o modo escuro), Recharts, Dexie 4 (IndexedDB), lucide-react, Vitest 5, vite-plugin-pwa 2, Capacitor 8 (Android). As páginas carregam sob demanda (`React.lazy`).
- `src/domain/`: **lógica pura e testada.** É onde ficam as regras; mexa aqui primeiro.
  - `fluxo.ts`: resumo do mês, histórico, categorias, `lerValor` (aceita 1.234,56), `rotuloMes`, `somarMeses`
  - `extrato.ts`: leitura de OFX (SGML e XML) e CSV (Nubank, colunas crédito/débito, `;` ou `,`), Windows-1252, categorias por palavra-chave e pelo histórico, detecção de repetidos (id do banco em `Lancamento.importado`, ou mesmo dia + tipo + valor)
  - `dividas.ts`, `sobras.ts`, `pendencias.ts`, `metas.ts`, `trilha.ts`, `mercado.ts`, `tipos.ts`
- **`src/plataforma.ts`: tudo o que muda entre plataformas** (navegador, PWA instalado, Android, iOS futuro). `plataforma()`, `RECURSOS` (textos e capacidades de cada uma), `salvarArquivo` (navegador baixa; nativo grava no cache e abre o compartilhar, porque o WebView não baixa blob) e `prepararPlataforma` (botão voltar do Android: fecha painel aberto, senão volta, senão sai). As telas não testam `Capacitor` direto: chame este arquivo. Para uma plataforma nova (iOS, desktop com Tauri/Electron), ensine `plataforma()` e preencha `RECURSOS`. Os plugins do Capacitor ficam na **mesma versão principal do `@capacitor/core`** (o npm instala a 9 por padrão, que exige core 9). `__VERSAO__` vem do `vite.config.ts` (package.json + commit do Actions).
- **Programa para Windows (`desktop/`, Electron):** carrega o mesmo app (build `WINDOWS=1` em `desktop/app`) por `giro://app/`, endereço fixo que não pode mudar (é a origem do IndexedDB). `preload.cjs` expõe só `window.giroDesktop` (tipos em `src/desktop.ts`), e `plataforma()` devolve `windows`. O Google fica no processo principal (`google.cjs`): login no navegador com retorno em `127.0.0.1` + PKCE, e o acesso é renovado sozinho (token guardado com `safeStorage`/DPAPI em `%APPDATA%\Giro`). O Google exige a chave secreta do cliente mesmo com PKCE; ela vem do segredo `GOOGLE_DESKTOP_SECRET` do Actions e nunca entra no código. O arquivo de dados ligado é vigiado e relido na hora. `.github/workflows/windows.yml` testa no Windows, gera o instalador e, na `master`, publica em `windows-latest`; `electron-updater` atualiza sozinho. Bateria: `scripts/teste-windows.cjs`.
- **Segurança:** `src/domain/cripto.ts` (Web Crypto: PIN guardado só como hash PBKDF2 com sal; backup protegido com AES-GCM + PBKDF2 310 mil iterações, formato `giro-backup-protegido`), `src/seguranca.ts` (config em `localStorage` `giro-seguranca`, fora do backup; tentativas: 5 erros = espera de 30 s que dobra; modo discreto `giro-discreto`, que faz `brl()` devolver `R$ ••••`), `src/components/Trava.tsx` (tela de PIN; com o app travado as telas nem são montadas; trava ao voltar do segundo plano após o tempo escolhido). Digital/rosto pelo `@capgo/capacitor-native-biometric` 8.x (só Android; permissão `USE_BIOMETRIC` no manifest). "Esqueci o PIN" = apagar tudo do aparelho (não há como recuperar). Limite honesto: a trava é de tela; os dados no IndexedDB não são criptografados.
- **Sincronização (offline primeiro):** `src/domain/sincronia.ts` (puro: foto com todos os registros por `uid` + exclusões; `mesclar` = vence o `atualizadoEm` mais recente, exclusão vence se for mais nova; ordem fixa por uid), `src/nuvem/motor.ts` (baixa, abre, mescla, aplica no aparelho, envia; automática 3 s depois de mudanças, ao voltar a internet/tela e a cada 5 min, sem abrir janelas), `src/nuvem/conector.ts` (interface; um conector por serviço) e `src/nuvem/google.ts` (Google Identity Services, token de 1 h, escopo `drive.appdata` não sensível, arquivo `giro.dados`). O arquivo da nuvem é gzip + AES-GCM com a "senha da nuvem" (`fecharNuvem`/`abrirNuvem` em `cripto.ts`); a chave fica no aparelho como `CryptoKey` não exportável na tabela `local`. Client ID: constante `CLIENT_ID_GIRO` em `google.ts` (projeto "Giro" no Google Cloud do Alessandro, cliente Web com origem `https://alessandromiranda-dev.github.io`; app em modo Teste, só usuários de teste entram). Pode ser trocado por `VITE_GOOGLE_CLIENT_ID` no build (variável `GOOGLE_CLIENT_ID` do repositório, que o proxy desta conta não deixa criar). **Android:** o Google bloqueia o login dentro do WebView, então lá o login é nativo com `@capgo/capacitor-social-login` 8 (`webClientId` = o cliente Web; precisa de um cliente **Android** no mesmo projeto do Google Cloud com pacote `io.github.cabousb.giro` e SHA-1 `E2:4C:71:72:2B:5F:7E:2C:CE:37:1F:44:1C:29:23:BA:20:1F:74:33` da `giro-debug.keystore`). O escopo do Drive exige o `MainActivity.java` modificado (repassa `onActivityResult` ao plugin). Em `capacitor.config.ts` só o provedor Google entra no APK. **Acesso de 1 hora:** o token do Google vence em 1 h; `renovacao` no conector renova sem login. No Android é sozinha (login silencioso: `filterByAuthorizedAccounts` + `autoSelectEnabled`); no navegador abre uma janelinha com `prompt: 'none'`, que só pode abrir depois de um gesto, então `motor.ts` renova no próximo toque/tecla quando faltam menos de 10 min. Para a Play Store, cadastre também o SHA-1 da chave de release e o da assinatura do Play. **OneDrive** (`src/nuvem/microsoft.ts`): MSAL (`@azure/msal-browser` 5, carregada só quando usa), escopos `Files.ReadWrite.AppFolder` + `User.Read`, arquivo em `/me/drive/special/approot:/giro.dados:`, sessão e renovação silenciosa pela MSAL (`cacheLocation: localStorage`). O pop-up volta em `auth-microsoft.html` (segunda entrada do Vite, `src/auth-microsoft.ts` com `broadcastResponseToMainFrame`), que o service worker não intercepta (`navigateFallbackDenylist`). Sem `CLIENT_ID_GIRO` em `microsoft.ts` o botão fica "em breve". Só no navegador (o WebView do Android não abre o pop-up). Testes: `src/nuvem/microsoft.test.ts` (MSAL e Graph simulados).
- `src/db/db.ts`: Dexie, **versão 3** (v3: `&uid` em todas as tabelas, tabelas `excluidos` e `local`; ganchos `creating/updating/deleting` carimbam `uid`/`atualizadoEm` e anotam exclusões). Antes era **versão 2** (a v2 acrescentou a tabela `metas`). O backup aceita arquivos v1 e v2. Ao mudar o schema, crie `version(4)` sem perder dados e escreva um teste de migração como `src/db/migracao.test.ts`.
- `src/content/`: textos do guia jurídico (`juridico.ts`) e da trilha (`trilha.ts`). `src/data/mercado.ts`: chamadas ao BCB e à brapi.
- `src/hooks.ts`: `useDados` / `useInsights` juntam tudo e calculam insights, dicas de metas e o estado da trilha.
- Testes: `src/domain/domain.test.ts`, `src/domain/investir.test.ts`, `src/db/backup.test.ts`, `src/db/migracao.test.ts`, `src/domain/extrato.test.ts`.

## Regras de negócio (não mudar sem ele pedir)
- **Saldo das contas** (`contas.ts`): a pessoa informa o saldo e o app soma o que for lançado **depois** naquela conta (`Lancamento.conta` + `lancadoEm`). Data anterior ao saldo não desconta de novo, data futura só entra no dia, e lançamento sem conta (cartão de crédito, extrato importado) não mexe em saldo. Corrigir o saldo recomeça a contagem. As contas ficam em `config.contas`, não numa tabela nova: versões antigas do app apagariam da nuvem uma tabela que não conhecem. "Sobra" é entradas menos saídas do mês, não é saldo.
- **Dívidas:** cartão rotativo e cheque especial vão sempre para o topo. Depois vem a avalanche (maior juros) ou a bola de neve (menor saldo). A simulação aplica juros, paga o mínimo e põe o extra na primeira da fila; marca "impossível" se a dívida nunca acaba.
- **Sobras** (`recomendarSobra`), nesta ordem: gastando mais do que ganha → alerta; dívida com juros acima de **1% a.m.** (`LIMITE_JUROS_CARO`) → quitar; reserva incompleta → Tesouro Selic ou CDB com liquidez diária; reserva completa → diversificar.
- **Reserva de emergência:** despesa média × meses. Na trilha, os meses vêm do perfil: CLT 6, autônomo 12, servidor 3.
- **SPC/Serasa:** a negativação vale por no máximo 5 anos a partir do **vencimento original** (CDC art. 43 §1º, Súmula 323 do STJ). Reconsultar a cada 30 dias. Juizado: até 20 salários mínimos sem advogado, até 40 com advogado.
- **Metas:** quanto guardar por mês = o que falta ÷ meses restantes, contando o que já foi guardado no mês. Metas atrasadas ficam fora da soma mensal. Se houver dívida cara, a dica sugere quitá-la primeiro.
- **Trilha Investir:** o nível 1 (reserva) está sempre aberto. Os níveis 2 (renda fixa), 3 (FIIs) e 4 (ações) exigem a base em dia (reserva completa, nenhuma dívida acima de 1% a.m., sobra ≥ 0) e o quiz anterior aprovado (3 de 3). Se a base piorar, os níveis voltam a travar.
- **Dados de mercado:** Selic, CDI e IPCA vêm da API SGS do BCB, guardados por 6 h para funcionar offline. As cotações vêm da brapi.dev. Sem chave, só aparecem os papéis de teste; a chave gratuita fica salva só no aparelho e fora do backup.

## Decisões e limites (explicar a ele se perguntar)
- **Os dados ficam só no aparelho** (IndexedDB). Não há servidor nem login. PWA e APK têm bancos **separados**; para passar dados de um para outro, use **Backup → Exportar/Importar**.
- **SPC/Serasa não têm API gratuita para pessoa física** (só contrato B2B com CNPJ). Por isso o registro é manual, com links oficiais: Serasa, SPC, Boa Vista, Registrato (BCB), CENPROT e consumidor.gov.br.
- **Open Finance:** só instituições autorizadas pelo BCB acessam a rede; para pessoa física, a saída é importar o extrato (escolhido por ele em nov/2026) ou um agregador pago (Pluggy, Belvo), que exige servidor para a chave secreta e faz os dados passarem por terceiros.
- O conteúdo jurídico e financeiro é **informativo** e mostra sempre o aviso de que não substitui advogado ou consultor. O CPF nunca é salvo.

## Build, testes e publicação
```bash
npm install
npm test                 # obrigatório antes de push
npm run build            # tsc + vite build (PWA em dist/)
npm run build:android    # CAPACITOR=1: build sem service worker + cap sync android
```
- `.github/workflows/deploy.yml`: em todo push na `master`, roda test, build (`BASE_PATH=/giro-financas/`) e publica `dist/` na branch **`gh-pages`** (peaceiris). O modo branch foi escolhido porque o GitHub ativa o Pages sozinho, e ele não precisa abrir Settings. A `gh-pages` tem um `404.html` que redireciona para o app.
- `.github/workflows/android.yml`: test, `build:android` e `gradlew assembleDebug` (JDK 21). Em PR, o APK fica como artifact; na `master`, é publicado na release `android-latest`. Só roda quando mudam `src/`, `public/`, `android/` e afins.
- **Assinatura do APK:** a chave de desenvolvimento fica versionada em `android/app/giro-debug.keystore` (senha `giro-debug`, alias `giro`), para cada versão instalar por cima da anterior. Para a Play Store, é preciso uma chave própria nos Secrets e um build release.
- **Ícones:** `public/` tem os do PWA (verde `#047857`, cifrão com seta de "giro") e `assets/` tem os de origem do Android (`npx @capacitor/assets generate --android --iconBackgroundColor '#047857'`).
- **Atualização do PWA:** com `autoUpdate`, o app procura versão nova a cada hora e sempre que volta para a tela.
- **GitHub nesta conta:** as ferramentas MCP do GitHub foram desativadas; use `gh api` (REST), porque os comandos `gh pr` e `gh release` não funcionam aqui. Exemplos:
  - abrir PR: `gh api repos/alessandromiranda-dev/giro-financas/pulls -f title=… -f head=<branch> -f base=master -f body=…`;
  - merge: `gh api -X PUT repos/alessandromiranda-dev/giro-financas/pulls/<n>/merge -f merge_method=merge -f sha=<head>`;
  - CI: `gh api repos/alessandromiranda-dev/giro-financas/commits/<sha>/check-runs`;
  - alertas de segurança: `gh api 'repos/alessandromiranda-dev/giro-financas/dependabot/alerts?state=open'`.
- **`overrides` no `package.json`:** forçam versões corrigidas de dependências indiretas que o pacote do meio ainda não aceita.
  - `workbox-build → glob ^14.0.2`;
  - `@capacitor/cli → tar ^8.0.2`: 16 alertas de dezembro de 2026; até o `@capacitor/cli` 9 pede `tar ^7`. O CLI só usa `tar.extract`, e o modelo Android extraído com o `tar` 8 é idêntico ao do 7.
  - Quando o pacote do meio passar a aceitar a versão nova, o override pode sair: confira com `npm ls <pacote>`.

## Como trabalhar neste repositório
1. Rode `git fetch origin master` e crie a branch a partir de `origin/master`, porque outras sessões também publicam. Faça a mudança e escreva ou ajuste os testes em `src/domain`.
2. Rode `bash .claude/skills/giro-financas/scripts/verificar.sh`, que testa, faz os builds e roda as baterias no navegador. Olhe os prints no celular e no computador, nos modos claro e escuro. Se criar uma tela ou fluxo novo, acrescente uma bateria em `scripts/` (veja `references/verificacao.md`).
3. Faça commit com mensagem em português e abra o PR para a `master`. **Faça o merge só se ele pedir naquela conversa.** Depois do merge, a publicação no site e no APK é automática; confira os workflows em Actions.
4. Não ponha nomes de modelo do Claude em commits, PRs ou código.

## Lições aprendidas (erros que já aconteceram)
- **Branch velha:** criar a branch sem `git fetch` fez o trabalho partir de uma master antiga, e quase sumiu uma funcionalidade. O push recusado foi o que avisou.
- **"Não mudou nada":** o app instalado só pega a versão nova quando a página recarrega ou volta para a tela. Peça para fechar e abrir o app; não mande limpar os dados do site, porque isso apaga tudo.
- **Teste falso no navegador:** com as páginas carregadas sob demanda, espere o conteúdo **mudar** (`waitForFunction`), não só aparecer. Senão o teste lê a tela anterior.
- **`capitalize` do CSS** põe maiúscula em toda palavra ("Novembro De 2026"). Use uma função que muda só a primeira letra.
- **Valores em reais:** campo de texto + `lerValor`. `type="number"` quebra a vírgula, e "2.000" precisa virar 2000.
- **Tailwind lê os arquivos de teste:** um texto como `[-3:BRT]` virou classe CSS inválida e quebrou o build. Os `*.test.ts` ficam fora do `content` do `tailwind.config.js`.
- **Contas:** escreva o teste antes de confiar. Já apareceram "valor inicial contado como guardado no mês" e "meta atrasada somando tudo no mês".
- **Medir antes de afirmar:** um "27 passos" era na verdade 25. Conte pela saída do script.
- **APIs externas:** confira o CORS (`access-control-allow-origin`) e se o host está liberado na rede do ambiente antes de escrever o código.
- **Assinatura do APK:** o `keytool -printcert -jarfile` não lê a assinatura v2. Use `scripts/cert-apk.py`.
- **Dependabot reabre:** um `npm audit` limpo hoje não garante amanhã. Falhas novas abrem alertas novos (foi o que aconteceu com o `tar`). Quando ele perguntar dos alertas, liste-os com `gh api` em vez de só rodar o `npm audit`.
- **"Botão voltar" é ambíguo:** ele entende como um botão na tela. O do sistema Android (gesto) não aparece; por isso existe a seta ← no topo.
- **Valores em reais:** use sempre `brl()` de `fluxo.ts` (nunca `toLocaleString` com BRL), senão o modo discreto deixa o valor aparecer.
- **Download no APK:** `<a download>` com blob não faz nada no WebView do Android. Use `salvarArquivo` de `src/plataforma.ts`.
- **Investimentos:** recomendar ação ou FII específico é atividade regulada (CVM). Mostre como exemplo para estudar, com aviso, e explique isso a ele se pedir "as melhores".

## Ideias que ficaram para depois
- Conexão automática com os bancos via agregador (Pluggy/Belvo), se ele quiser pagar e ter um servidor.
- Publicar na Play Store (chave de release, AAB).
- Testar o APK num celular de verdade (até agora foi validado só por inspeção do arquivo).
