# 💸 Giro: Finanças Pessoais

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-offline-5A0FC8?logo=pwa&logoColor=white)
![Android](https://img.shields.io/badge/Android-Capacitor-3DDC84?logo=android&logoColor=white)
![Testes](https://img.shields.io/badge/testes-Vitest-6E9F18?logo=vitest&logoColor=white)

App de finanças pessoais para registrar o giro do dinheiro e receber orientações práticas: quanto sobrou, qual dívida pagar primeiro, onde aplicar a sobra e como resolver pendências no SPC/Serasa.

🔗 **Demo:** https://alessandromiranda-dev.github.io/giro-financas/ · 💻 **Windows:** [instalador](https://github.com/alessandromiranda-dev/giro-financas/releases/download/windows-latest/Giro-Instalador.exe) · 📱 **APK Android:** [baixar](https://github.com/alessandromiranda-dev/giro-financas/releases/download/android-latest/giro.apk) · 📖 **Guia:** [docs/PASSO-A-PASSO.md](docs/PASSO-A-PASSO.md)

> Feito com ajuda de IA (Claude Code): eu defini as regras, revisei e testei.

<p align="center">
  <img src="docs/img/painel-desktop.png" alt="Painel do Giro no computador" width="68%">
  &nbsp;
  <img src="docs/img/painel-celular.png" alt="Painel do Giro no celular" width="24%">
</p>

## O que eu pratiquei neste projeto

- **Front-end moderno:** React + TypeScript com Vite, Tailwind CSS, rotas e gráficos (Recharts), tema claro/escuro.
- **Lógica de negócio testada:** regras financeiras isoladas em `src/domain/` e cobertas por testes com Vitest (94 testes).
- **Dados offline:** banco local no navegador com IndexedDB (Dexie), migração de versões e backup em JSON.
- **App instalável:** PWA com service worker (Workbox), app Android nativo com Capacitor e programa para Windows com Electron.
- **CI/CD:** GitHub Actions testa, compila e publica o site no GitHub Pages e gera o APK a cada push.

## Funcionalidades

- **Lançamentos:** receitas e despesas por categoria, com recorrência mensal.
- **Painel:** sobra do mês, gráfico dos últimos 6 meses, gastos por categoria e alertas.
- **Dívidas:** ordem sugerida de pagamento (avalanche ou bola de neve) e simulação de quanto tempo e quanto de juros até quitar.
- **Sobras:** onde aplicar o dinheiro que sobra (quitar dívida cara → reserva de emergência → diversificar).
- **SPC/Serasa:** links oficiais de consulta gratuita, registro das pendências, alerta do prazo de 5 anos (CDC art. 43 §1º) e lembrete de reconsulta.
- **Guia jurídico:** direitos e passo a passo por situação, canal certo para reclamar e modelo de reclamação pronto.
- **Backup:** exportar e importar JSON.

> Os dados ficam **somente no seu navegador** (IndexedDB). Nada é enviado para servidores.
> O conteúdo jurídico e financeiro é educativo e **não substitui advogado nem consultor**.

## 📲 Instalar

- **Celular ou computador:** abra a [demo](https://alessandromiranda-dev.github.io/giro-financas/) e toque em **Instalar** (no iPhone, pelo Safari: Compartilhar → Adicionar à Tela de Início).
- **Android:** baixe o [APK](https://github.com/alessandromiranda-dev/giro-financas/releases/download/android-latest/giro.apk) e instale.

O passo a passo completo, o backup entre aparelhos e os detalhes de como o APK é gerado estão no [guia](docs/PASSO-A-PASSO.md).

## Como rodar

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes da lógica financeira
npm run build    # gera a versão de produção em dist/
npm run build:windows  # telas do programa de Windows (depois: cd desktop && npm ci && npm start)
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
