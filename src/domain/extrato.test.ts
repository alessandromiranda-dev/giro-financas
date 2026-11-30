import { describe, expect, it } from 'vitest';
import {
  decodificar, ehPagamentoFatura, inverterSinais, lerData, lerExtrato, lerValorComSinal, prepararImportacao, sugerirCategoria,
} from './extrato';
import type { Lancamento } from './tipos';

// OFX antigo (SGML, sem fechar as tags), como Itaú, Bradesco e Caixa exportam
const OFX_SGML = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
CHARSET:1252

<OFX>
<SIGNONMSGSRSV1><SONRS><FI><ORG>Banco Teste<FID>341</FI></SONRS></SIGNONMSGSRSV1>
<BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>0341<ACCTID>12345</BANKACCTFROM>
<BANKTRANLIST>
<DTSTART>20261101<DTEND>20261130
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261105120000[-3:BRT]
<TRNAMT>3500.00
<FITID>A1
<MEMO>SALARIO EMPRESA X
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261106
<TRNAMT>-89,90
<FITID>A2
<NAME>PAG*IFOOD
<MEMO>Compra no débito
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261110
<TRNAMT>-1200.00
<FITID>A3
<MEMO>PAGAMENTO FATURA CARTAO
</STMTTRN>
</BANKTRANLIST>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

// OFX novo (XML)
const OFX_XML = `<?xml version="1.0" encoding="UTF-8"?><?OFX OFXHEADER="200" VERSION="220"?>
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261103</DTPOSTED><TRNAMT>-55.00</TRNAMT><FITID>X9</FITID><MEMO>Uber &amp; Cia</MEMO></STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

describe('valores e datas', () => {
  it('lê valores em vários formatos', () => {
    expect(lerValorComSinal('-1.234,56')).toBe(-1234.56);
    expect(lerValorComSinal('1,234.56')).toBe(1234.56);
    expect(lerValorComSinal('R$ 50,00')).toBe(50);
    expect(lerValorComSinal('(50,00)')).toBe(-50);
    expect(lerValorComSinal('50,00 D')).toBe(-50);
    expect(lerValorComSinal('2.000')).toBe(2000);
    expect(lerValorComSinal('-50.5')).toBe(-50.5);
    expect(lerValorComSinal('abc')).toBeNaN();
  });

  it('lê datas em vários formatos', () => {
    expect(lerData('31/12/2026')).toBe('2026-12-31');
    expect(lerData('01/02/26')).toBe('2026-02-01');
    expect(lerData('2026-12-31')).toBe('2026-12-31');
    expect(lerData('20261231120000[-3:BRT]')).toBe('2026-12-31');
    expect(lerData('31/13/2026')).toBeNull();
    expect(lerData('Data')).toBeNull();
  });

  it('decodifica UTF-8 e Windows-1252', () => {
    expect(decodificar(new TextEncoder().encode('Padaria São João'))).toBe('Padaria São João');
    // "ã" em Windows-1252 é o byte 0xE3, que não é UTF-8 válido sozinho
    expect(decodificar(new Uint8Array([0x53, 0xe3, 0x6f]))).toBe('São');
  });
});

describe('OFX', () => {
  it('lê o OFX antigo (SGML)', () => {
    const l = lerExtrato(OFX_SGML);
    expect(l.formato).toBe('OFX');
    expect(l.banco).toBe('Banco Teste');
    expect(l.movimentos).toHaveLength(3);
    // do mais novo para o mais antigo
    expect(l.movimentos.map((m) => m.data)).toEqual(['2026-11-10', '2026-11-06', '2026-11-05']);
    const ifood = l.movimentos.find((m) => m.idBanco === 'A2')!;
    expect(ifood.valor).toBe(-89.9);
    expect(ifood.descricao).toBe('PAG*IFOOD Compra no débito');
  });

  it('lê o OFX novo (XML)', () => {
    const l = lerExtrato(OFX_XML);
    expect(l.movimentos).toEqual([{ data: '2026-11-03', descricao: 'Uber & Cia', valor: -55, idBanco: 'X9' }]);
  });
});

describe('CSV', () => {
  it('lê o extrato da conta do Nubank', () => {
    const csv = 'Data,Valor,Identificador,Descrição\n05/11/2026,3500.00,abc-1,Transferência recebida - EMPRESA\n06/11/2026,-42.50,abc-2,"Compra no débito - Padaria, Pão & Cia"';
    const l = lerExtrato(csv);
    expect(l.formato).toBe('CSV');
    expect(l.movimentos).toEqual([
      { data: '2026-11-06', descricao: 'Compra no débito - Padaria, Pão & Cia', valor: -42.5 },
      { data: '2026-11-05', descricao: 'Transferência recebida - EMPRESA', valor: 3500 },
    ]);
  });

  it('inverte o sinal na fatura do cartão do Nubank', () => {
    const l = lerExtrato('date,title,amount\n2026-11-08,Netflix,55.90\n2026-11-09,Estorno,-10.00');
    expect(l.movimentos.map((m) => m.valor)).toEqual([10, -55.9]);
  });

  it('aceita ponto e vírgula, cabeçalho depois de outras linhas e colunas de crédito e débito', () => {
    const csv = [
      'Extrato de conta corrente',
      'Agência: 0001;Conta: 12345-6',
      'Data;Histórico;Crédito (R$);Débito (R$);Saldo (R$)',
      '01/11/2026;SALDO ANTERIOR;;;1.000,00',
      '02/11/2026;SUPERMERCADO BOM PRECO;;1.234,56;-234,56',
      '03/11/2026;PIX RECEBIDO;200,00;;-34,56',
      'Total;;200,00;1.234,56;',
    ].join('\r\n');
    const l = lerExtrato(csv);
    expect(l.movimentos).toEqual([
      { data: '2026-11-03', descricao: 'PIX RECEBIDO', valor: 200 },
      { data: '2026-11-02', descricao: 'SUPERMERCADO BOM PRECO', valor: -1234.56 },
    ]);
  });

  it('avisa quando não reconhece o arquivo', () => {
    expect(() => lerExtrato('nome,idade\nAna,30')).toThrow(/colunas/);
    expect(() => lerExtrato('Data;Valor\n')).toThrow(/nenhuma movimentação/);
  });
});

describe('categorias e importação', () => {
  it('sugere categorias pela descrição', () => {
    expect(sugerirCategoria('PAG*IFOOD', 'despesa')).toBe('Alimentação');
    expect(sugerirCategoria('UBER *TRIP', 'despesa')).toBe('Transporte');
    expect(sugerirCategoria('Drogaria São Paulo', 'despesa')).toBe('Saúde');
    expect(sugerirCategoria('NETFLIX.COM', 'despesa')).toBe('Assinaturas');
    expect(sugerirCategoria('Mercado Livre', 'despesa')).toBe('Compras');
    expect(sugerirCategoria('ENEL DISTRIBUICAO', 'despesa')).toBe('Contas (luz/água/internet)');
    expect(sugerirCategoria('SALARIO EMPRESA X', 'receita')).toBe('Salário');
    expect(sugerirCategoria('Transferência de João', 'despesa')).toBe('Outros');
    // aprende com o que já foi lançado
    expect(sugerirCategoria('Academia Fit', 'despesa', new Map([['despesa|academia fit', 'Saúde']]))).toBe('Saúde');
  });

  it('reconhece o pagamento da fatura do cartão', () => {
    expect(ehPagamentoFatura('PAGAMENTO FATURA CARTAO')).toBe(true);
    expect(ehPagamentoFatura('Pagamento de fatura')).toBe(true);
    expect(ehPagamentoFatura('Padaria')).toBe(false);
  });

  it('prepara os lançamentos e desmarca repetidos e o pagamento da fatura', () => {
    const existentes: Lancamento[] = [
      { tipo: 'receita', descricao: 'Salário', valor: 3500, data: '2026-11-05', categoria: 'Salário', recorrente: true },
    ];
    const itens = prepararImportacao(lerExtrato(OFX_SGML), existentes);
    const [fatura, ifood, salario] = itens;
    expect(salario.repetido).toBe(true);
    expect(salario.marcado).toBe(false);
    expect(fatura.fatura).toBe(true);
    expect(fatura.marcado).toBe(false);
    expect(ifood.marcado).toBe(true);
    expect(ifood.lancamento).toEqual({
      tipo: 'despesa', descricao: 'PAG*IFOOD Compra no débito', valor: 89.9, data: '2026-11-06',
      categoria: 'Alimentação', recorrente: false, importado: 'Banco Teste:A2',
    });
  });

  it('não marca como repetido duas compras iguais quando só uma já existe', () => {
    const csv = 'Data;Descrição;Valor\n10/11/2026;Café;-5,00\n10/11/2026;Café;-5,00';
    const existentes: Lancamento[] = [{ tipo: 'despesa', descricao: 'Café', valor: 5, data: '2026-11-10', categoria: 'Alimentação', recorrente: false }];
    const itens = prepararImportacao(lerExtrato(csv), existentes);
    expect(itens.map((i) => i.repetido)).toEqual([true, false]);
  });

  it('reconhece o mesmo arquivo importado de novo pelo id do banco', () => {
    const primeira = prepararImportacao(lerExtrato(OFX_XML), []);
    const salvos = primeira.map((i) => i.lancamento);
    // mesmo que a data ou o valor tenham sido editados depois
    salvos[0] = { ...salvos[0], valor: 60 };
    expect(prepararImportacao(lerExtrato(OFX_XML), salvos)[0].repetido).toBe(true);
  });

  it('inverte entradas e saídas quando pedido', () => {
    const l = inverterSinais(lerExtrato(OFX_XML));
    expect(l.movimentos[0].valor).toBe(55);
  });
});
