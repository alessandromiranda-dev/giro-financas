# 💸 Giro: Finanças Pessoais

Web app para registrar o giro do seu dinheiro e receber orientações práticas.

📖 **Guia completo, em linguagem simples: [docs/PASSO-A-PASSO.md](docs/PASSO-A-PASSO.md)**

📡 Neste repositório também está o **[Radar de Confluências](sinais/README.md)** (app separado de sinais M1/M5 para forex e BTC).


- **Lançamentos:** receitas e despesas por categoria, com recorrência mensal.
- **Painel:** sobra do mês, gráfico dos últimos 6 meses, gastos por categoria e alertas.
- **Dívidas:** ordem sugerida de pagamento (avalanche ou bola de neve) e simulação de quanto tempo e quanto de juros até quitar.
- **Sobras:** onde aplicar o dinheiro que sobra (quitar dívida cara → reserva de emergência → diversificar).
- **SPC/Serasa:** links oficiais de consulta gratuita, registro das pendências, alerta do prazo de 5 anos (CDC art. 43 §1º) e lembrete de reconsulta.
- **Guia jurídico:** direitos e passo a passo por situação, canal certo para reclamar e modelo de reclamação pronto.
- **Backup:** exportar e importar JSON.

> Os dados ficam **somente no seu navegador** (IndexedDB). Nada é enviado para servidores.
> O conteúdo jurídico e financeiro é educativo e **não substitui advogado nem consultor**.

## 📲 Instalar no celular e no computador

O Giro é um **PWA** (Progressive Web App): instala direto pelo navegador, ganha ícone próprio, abre em tela cheia e **funciona sem internet**. Depois de publicado, o endereço é:

**https://cabousb.github.io/hello-world/**

| Aparelho | Como instalar |
|---|---|
| **Android** (Chrome) | Abra o link → toque em **Instalar** no topo (ou menu ⋮ → *Instalar app*). Ou use o [app Android](#-app-android-apk). |
| **iPhone / iPad** (Safari) | Abra o link no **Safari** → **Compartilhar** (□↑) → **Adicionar à Tela de Início**. |
| **Windows / Mac / Linux** (Chrome ou Edge) | Abra o link → clique em **Instalar** ou no ícone de instalar na barra de endereço. |

Os dados ficam salvos **em cada aparelho**, separadamente. Para levar os dados de um aparelho para outro, use **Backup → Exportar** em um e **Importar** no outro.

### Publicação
A cada push na `master`, o workflow `.github/workflows/deploy.yml` testa, compila e grava o site na branch `gh-pages`, que o GitHub Pages publica automaticamente.
Se o site não abrir, confira em **Settings → Pages** se a fonte é **Deploy from a branch → `gh-pages` / root**.

## 🤖 App Android (APK)

Além do PWA, o Giro também existe como app Android de verdade, gerado com [Capacitor](https://capacitorjs.com/).

**Para instalar no celular:**
1. No Android, abra **https://github.com/cabousb/hello-world/releases/download/android-latest/giro.apk** e baixe o arquivo.
2. Abra o `giro.apk` baixado. Na primeira vez o Android pede para **permitir instalar apps desta fonte** (do Chrome ou do gerenciador de arquivos): permita e volte.
3. Toque em **Instalar**. Para atualizar, baixe o APK de novo e instale por cima: os dados continuam.

O app guarda os dados **separado** do PWA. Para levar seus dados, use **Backup → Exportar** no PWA e **Importar** no app.

**Como o APK é feito:** o workflow `.github/workflows/android.yml` roda `npm run build:android` (o mesmo build do site, sem service worker, copiado para `android/`) e compila com Gradle.
- Em pull requests, o APK fica disponível como *artifact* do workflow.
- Na `master`, ele também é publicado na release `android-latest`, que é o link acima.

**Assinatura:** o APK é assinado com uma chave de desenvolvimento versionada em `android/app/giro-debug.keystore`, com senha pública. Assim todas as versões têm a mesma assinatura e o Android aceita atualizar. Para publicar na **Play Store**, gere uma chave própria, guarde-a nos *Secrets* do GitHub e use um build `release` assinado com ela.

**Ícones:** as imagens de origem estão em `assets/`. Para gerar de novo: `npx @capacitor/assets generate --android --iconBackgroundColor '#047857'`.

## Como rodar

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes da lógica financeira
npm run build    # gera a versão de produção em dist/
npm run build:android  # build para o app Android + cópia para android/ (precisa do Android SDK para compilar)
```

## Estrutura

```
src/domain/    lógica pura e testada (fluxo, dívidas, sobras, pendências)
src/db/        banco local (Dexie/IndexedDB) e backup
src/content/   textos do guia jurídico e links oficiais
src/pages/     telas
src/components componentes visuais
```

Stack: React + TypeScript + Vite, Tailwind CSS, Recharts, Dexie, Vitest, vite-plugin-pwa (Workbox).
