# 💸 Giro: Finanças Pessoais

Web app para registrar o giro do seu dinheiro e receber orientações práticas:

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
| **Android** (Chrome) | Abra o link → toque em **⬇ Instalar app** no topo (ou menu ⋮ → *Instalar app*). |
| **iPhone / iPad** (Safari) | Abra o link no **Safari** → **Compartilhar** (□↑) → **Adicionar à Tela de Início**. |
| **Windows / Mac / Linux** (Chrome ou Edge) | Abra o link → clique em **⬇ Instalar app** ou no ícone de instalar na barra de endereço. |

Os dados ficam salvos **em cada aparelho**, separadamente. Para levar os dados de um aparelho para outro, use **Backup → Exportar** em um e **Importar** no outro.

### Publicação
A cada push na `master`, o workflow `.github/workflows/deploy.yml` testa, compila e grava o site na branch `gh-pages`, que o GitHub Pages publica automaticamente.
Se o site não abrir, confira em **Settings → Pages** se a fonte é **Deploy from a branch → `gh-pages` / root**.

## Como rodar

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes da lógica financeira
npm run build    # gera a versão de produção em dist/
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
