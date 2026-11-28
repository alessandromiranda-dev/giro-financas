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

Stack: React + TypeScript + Vite, Tailwind CSS, Recharts, Dexie, Vitest.
