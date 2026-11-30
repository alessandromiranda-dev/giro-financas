// Leitura de extratos baixados no app ou no site do banco (OFX ou CSV).
// Tudo acontece no aparelho: o arquivo não é enviado para lugar nenhum.
import { CATEGORIAS_DESPESA, CATEGORIAS_RECEITA, type Lancamento, type TipoLancamento } from './tipos';

/** Uma linha do extrato. Valor positivo = entrou dinheiro; negativo = saiu. */
export interface Movimento {
  data: string;
  descricao: string;
  valor: number;
  /** identificador que o banco dá à transação (FITID no OFX), quando existe */
  idBanco?: string;
}

export interface LeituraExtrato {
  formato: 'OFX' | 'CSV';
  /** código ou nome do banco, quando o arquivo informa */
  banco?: string;
  movimentos: Movimento[];
}

/** Converte os bytes do arquivo em texto. Bancos brasileiros costumam usar Windows-1252 em vez de UTF-8. */
export function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/**
 * Lê um valor com sinal em qualquer formato comum:
 * "-1.234,56", "1,234.56", "R$ 50,00", "(50,00)", "50,00 D", "-50.5".
 */
export function lerValorComSinal(texto: string): number {
  let t = texto.trim().replace(/\s|R\$/gi, '');
  let negativo = false;
  if (/^\(.*\)$/.test(t)) { negativo = true; t = t.slice(1, -1); }
  if (/[Dd]$/.test(t)) { negativo = true; t = t.slice(0, -1); }
  else if (/[Cc]$/.test(t)) t = t.slice(0, -1);
  if (t.startsWith('-')) { negativo = !negativo; t = t.slice(1); }
  else if (t.startsWith('+')) t = t.slice(1);
  if (t.endsWith('-')) { negativo = !negativo; t = t.slice(0, -1); }

  const ultimaVirgula = t.lastIndexOf(',');
  const ultimoPonto = t.lastIndexOf('.');
  if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
    // o separador que vem por último é o decimal
    t = ultimaVirgula > ultimoPonto ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  } else if (ultimaVirgula >= 0) {
    t = t.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    t = t.replace(/\./g, ''); // "2.000" é dois mil
  }
  const n = Number(t);
  if (!Number.isFinite(n) || t === '') return NaN;
  return Math.round((negativo ? -n : n) * 100) / 100;
}

/** "31/12/2026", "31/12/26", "31-12-2026", "2026-12-31" ou "20261231" → "2026-12-31". */
export function lerData(texto: string): string | null {
  const t = texto.trim();
  let a: number, m: number, d: number;
  let r = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (r) [a, m, d] = [+r[1], +r[2], +r[3]];
  else if ((r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/.exec(t))) {
    [d, m, a] = [+r[1], +r[2], +r[3]];
    if (a < 100) a += 2000;
  } else if ((r = /^(\d{4})(\d{2})(\d{2})/.exec(t))) [a, m, d] = [+r[1], +r[2], +r[3]];
  else return null;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Junta espaços repetidos e tira entidades HTML simples que alguns OFX trazem. */
const limpar = (t: string) =>
  t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

// ---------------- OFX ----------------

function campoOFX(bloco: string, tag: string): string | undefined {
  // vale para OFX antigo (SGML, sem fechar a tag) e para o novo (XML)
  const r = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(bloco);
  const v = r?.[1].trim();
  return v ? v : undefined;
}

export function lerOFX(texto: string): LeituraExtrato {
  const movimentos: Movimento[] = [];
  const blocos = texto.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi) ?? [];
  for (const b of blocos) {
    const data = lerData(campoOFX(b, 'DTPOSTED') ?? '');
    const valor = lerValorComSinal(campoOFX(b, 'TRNAMT') ?? '');
    if (!data || !Number.isFinite(valor) || valor === 0) continue;
    const memo = campoOFX(b, 'MEMO');
    const nome = campoOFX(b, 'NAME');
    // alguns bancos põem o nome em NAME e o detalhe em MEMO; outros repetem
    const descricao = limpar(memo && nome && !memo.toLowerCase().includes(nome.toLowerCase()) ? `${nome} ${memo}` : memo ?? nome ?? 'Sem descrição');
    movimentos.push({ data, descricao, valor, idBanco: campoOFX(b, 'FITID') });
  }
  const banco = campoOFX(texto, 'ORG') ?? campoOFX(texto, 'BANKID');
  return { formato: 'OFX', banco, movimentos };
}

// ---------------- CSV ----------------

/** Divide uma linha respeitando aspas ("Padaria; café" continua sendo uma coluna só). */
function dividirLinha(linha: string, sep: string): string[] {
  const celulas: string[] = [];
  let atual = '';
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') {
      if (aspas && linha[i + 1] === '"') { atual += '"'; i++; } else aspas = !aspas;
    } else if (c === sep && !aspas) { celulas.push(atual.trim()); atual = ''; }
    else atual += c;
  }
  celulas.push(atual.trim());
  return celulas;
}

/** Tira acentos e deixa minúsculo, para comparar textos. */
export const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const COLUNAS = {
  data: /^(data|date|dt)\b/,
  descricao: [/descri/, /historico/, /^title$/, /lancamento/, /estabelecimento/, /^memo$/, /detalhe/],
  valor: /^(valor|amount|quantia|montante)/,
  entrada: /^(credito|entrada)/,
  saida: /^(debito|saida)/,
};

interface MapaColunas { data: number; descricao: number; valor: number; entrada: number; saida: number }

function mapear(cabecalho: string[]): MapaColunas | null {
  const h = cabecalho.map(normalizar);
  const achar = (r: RegExp) => h.findIndex((c) => r.test(c));
  let descricao = -1;
  for (const r of COLUNAS.descricao) if ((descricao = achar(r)) >= 0) break;
  const mapa = { data: achar(COLUNAS.data), descricao, valor: achar(COLUNAS.valor), entrada: achar(COLUNAS.entrada), saida: achar(COLUNAS.saida) };
  if (mapa.data < 0 || (mapa.valor < 0 && mapa.entrada < 0 && mapa.saida < 0)) return null;
  return mapa;
}

/** Linhas de saldo não são movimentações. */
const ehSaldo = (d: string) => /^(saldo|s a l d o)|saldo (anterior|do dia|final|disponivel)/.test(normalizar(d));

export function lerCSV(texto: string): LeituraExtrato {
  const linhas = texto.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (linhas.length === 0) throw new Error('O arquivo está vazio.');

  // o cabeçalho pode não ser a primeira linha (alguns bancos põem nome e agência antes)
  let mapa: MapaColunas | null = null;
  let sep = ';';
  let inicio = -1;
  for (let i = 0; i < Math.min(linhas.length, 15) && !mapa; i++) {
    for (const s of [';', ',', '\t']) {
      const m = mapear(dividirLinha(linhas[i], s));
      if (m) { mapa = m; sep = s; inicio = i + 1; break; }
    }
  }
  if (!mapa) throw new Error('Não encontrei as colunas de data e valor neste CSV.');

  const cab = dividirLinha(linhas[inicio - 1], sep).map(normalizar);
  // a fatura do cartão do Nubank (date,title,amount) mostra compras como valor positivo
  const cartaoNubank = cab.join(',') === 'date,title,amount';

  const movimentos: Movimento[] = [];
  for (const linha of linhas.slice(inicio)) {
    const c = dividirLinha(linha, sep);
    const data = lerData(c[mapa.data] ?? '');
    if (!data) continue;
    let valor: number;
    if (mapa.valor >= 0) valor = lerValorComSinal(c[mapa.valor] ?? '');
    else {
      const entrada = Math.abs(lerValorComSinal(c[mapa.entrada] ?? '') || 0);
      const saida = Math.abs(lerValorComSinal(c[mapa.saida] ?? '') || 0);
      valor = entrada - saida;
    }
    if (!Number.isFinite(valor) || valor === 0) continue;
    if (cartaoNubank) valor = -valor;
    const descricao = limpar(mapa.descricao >= 0 ? c[mapa.descricao] ?? '' : '') || 'Sem descrição';
    if (ehSaldo(descricao)) continue;
    movimentos.push({ data, descricao, valor });
  }
  return { formato: 'CSV', movimentos };
}

/** Descobre o formato pelo conteúdo e lê o extrato. */
export function lerExtrato(texto: string): LeituraExtrato {
  const leitura = /<OFX>|<STMTTRN>|OFXHEADER/i.test(texto) ? lerOFX(texto) : lerCSV(texto);
  if (leitura.movimentos.length === 0) throw new Error('Não achei nenhuma movimentação neste arquivo.');
  leitura.movimentos.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
  return leitura;
}

// ---------------- Categorias e repetidos ----------------

const PALAVRAS: [string, RegExp][] = [
  ['Assinaturas', /netflix|spotify|disney|prime video|amazon prime|hbo|youtube|globoplay|deezer|apple\.com|icloud|google (one|storage)|assinatura|paramount|crunchyroll/],
  ['Alimentação', /mercado(?! ?livre|pago)|supermerc|ifood|restaurante|padaria|panificadora|lanchonete|acougue|hortifruti|atacad|assai|carrefour|pao de acucar|burger|mc ?donald|rappi|pizza|sorvete|cafe(teria)?\b|lanches/],
  ['Transporte', /uber|\b99\s?(app|pop|taxi)?\b|cabify|posto|combust|shell|ipiranga|petrobras|estacion|pedagio|sem parar|conectcar|veloe|metro|onibus|bilhete unico|passagem/],
  ['Saúde', /farmac|drogaria|droga ?raia|drogasil|pacheco|pague menos|hospital|clinica|laborat|unimed|amil|hapvida|odonto|dentista|consulta|medic/],
  ['Educação', /escola|faculdade|universidade|curso|udemy|alura|coursera|livraria|mensalidade escolar|material escolar/],
  ['Contas (luz/água/internet)', /enel|cemig|copel|\blight\b|sabesp|copasa|cedae|energia|eletric|\bagua\b|saneamento|internet|\bvivo\b|\bclaro\b|\btim\b|telefon|\bgas\b|comgas|ultragaz/],
  ['Moradia', /aluguel|condominio|iptu|imobiliaria/],
  ['Dívidas', /emprestimo|financiamento|juros|\biof\b|parcela|acordo|renegocia/],
  ['Lazer', /cinema|ingresso|sympla|\bbar\b|boteco|show|steam|playstation|xbox|nintendo|viagem|hotel|airbnb|booking|decolar/],
  ['Compras', /amazon|mercado ?livre|shopee|magalu|magazine|americanas|shein|aliexpress|renner|riachuelo|c&a|casas bahia|loja/],
];

const PALAVRAS_RECEITA: [string, RegExp][] = [
  ['Salário', /salario|folha|proventos|remuneracao|holerite|adiantamento salarial/],
  ['Rendimentos', /rendimento|dividendo|juros sobre capital|cashback|remuneracao (da conta|aplicacao)/],
  ['Vendas', /venda/],
];

/** Pagamento da fatura do cartão: se o extrato do cartão também for importado, contaria duas vezes. */
export const ehPagamentoFatura = (descricao: string) =>
  /pagamento (de |da )?fatura|pgto fatura|pagto cart|pagamento cart(ao|\b)|fatura cart/.test(normalizar(descricao));

/**
 * Sugere a categoria pela descrição. Primeiro procura um lançamento antigo com a mesma descrição
 * (aprende com o que a pessoa já usou); depois, por palavras conhecidas.
 */
export function sugerirCategoria(descricao: string, tipo: TipoLancamento, anteriores: Map<string, string> = new Map()): string {
  const d = normalizar(descricao);
  const conhecida = anteriores.get(`${tipo}|${d}`);
  if (conhecida) return conhecida;
  for (const [categoria, r] of tipo === 'receita' ? PALAVRAS_RECEITA : PALAVRAS) if (r.test(d)) return categoria;
  return 'Outros';
}

export interface ItemPrevia {
  lancamento: Lancamento;
  /** já existe um lançamento igual (mesmo dia, tipo e valor, ou o mesmo id do banco) */
  repetido: boolean;
  fatura: boolean;
  /** vem marcado para importar? */
  marcado: boolean;
}

/** Transforma as movimentações em lançamentos, marcando os que parecem já ter sido lançados. */
export function prepararImportacao(leitura: LeituraExtrato, existentes: Lancamento[]): ItemPrevia[] {
  const anteriores = new Map<string, string>();
  const categoriasValidas = new Set([...CATEGORIAS_DESPESA, ...CATEGORIAS_RECEITA]);
  for (const l of existentes) if (categoriasValidas.has(l.categoria) && l.categoria !== 'Outros') anteriores.set(`${l.tipo}|${normalizar(l.descricao)}`, l.categoria);

  const ids = new Set(existentes.map((l) => l.importado).filter(Boolean));
  // cada lançamento existente só "cobre" uma linha do extrato (duas compras iguais no mesmo dia continuam valendo)
  const livres = new Map<string, number>();
  for (const l of existentes) {
    const chave = `${l.data}|${l.tipo}|${l.valor.toFixed(2)}`;
    livres.set(chave, (livres.get(chave) ?? 0) + 1);
  }

  return leitura.movimentos.map((m) => {
    const tipo: TipoLancamento = m.valor > 0 ? 'receita' : 'despesa';
    const valor = Math.abs(m.valor);
    const importado = m.idBanco ? `${leitura.banco ?? 'banco'}:${m.idBanco}` : undefined;
    const chave = `${m.data}|${tipo}|${valor.toFixed(2)}`;
    let repetido = !!importado && ids.has(importado);
    if (!repetido && (livres.get(chave) ?? 0) > 0) {
      repetido = true;
      livres.set(chave, livres.get(chave)! - 1);
    }
    const fatura = tipo === 'despesa' && ehPagamentoFatura(m.descricao);
    const lancamento: Lancamento = {
      tipo,
      descricao: m.descricao,
      valor,
      data: m.data,
      categoria: sugerirCategoria(m.descricao, tipo, anteriores),
      recorrente: false,
      ...(importado ? { importado } : {}),
    };
    return { lancamento, repetido, fatura, marcado: !repetido && !fatura };
  });
}

/** Troca entradas por saídas (para CSVs de cartão que mostram compras como valor positivo). */
export function inverterSinais(leitura: LeituraExtrato): LeituraExtrato {
  return { ...leitura, movimentos: leitura.movimentos.map((m) => ({ ...m, valor: -m.valor })) };
}
