import type { Pendencia } from '../domain/tipos';
import { formatarData, somarAnos } from '../domain/pendencias';

export const LINKS_OFICIAIS = [
  { nome: 'Serasa: consulta grátis do CPF', url: 'https://www.serasa.com.br/', desc: 'App ou site. Mostra dívidas negativadas e o score.' },
  { nome: 'SPC Brasil: consulta do consumidor', url: 'https://www.spcbrasil.org.br/', desc: 'Consulta gratuita do próprio CPF pelo site.' },
  { nome: 'Boa Vista (Consumidor Positivo)', url: 'https://www.consumidorpositivo.com.br/', desc: 'Terceiro birô de crédito. Consulte também.' },
  { nome: 'Registrato: Banco Central', url: 'https://www.bcb.gov.br/cidadaniafinanceira/registrato', desc: 'Todas as suas dívidas em bancos (SCR), contas e chaves Pix. É oficial e gratuito, entrando com a conta gov.br.' },
  { nome: 'Serasa Limpa Nome', url: 'https://www.serasa.com.br/limpa-nome-online/', desc: 'Ofertas de acordo com desconto.' },
  { nome: 'consumidor.gov.br', url: 'https://www.consumidor.gov.br/', desc: 'Reclamação oficial e gratuita. As empresas respondem em até 10 dias.' },
  { nome: 'Consulta de protestos (CENPROT)', url: 'https://www.protestodetitulos.org.br/', desc: 'Mostra se há títulos protestados em cartório no seu CPF.' },
];

export interface Situacao {
  id: string;
  titulo: string;
  pergunta: string;
  direitos: string[];
  passos: string[];
}

export const SITUACOES: Situacao[] = [
  {
    id: 'desconhecida',
    titulo: 'Não reconheço a dívida',
    pergunta: 'Apareceu uma dívida que você nunca fez (possível fraude)?',
    direitos: [
      'Quem cobra tem que provar que a dívida existe (CDC art. 6º, VIII: inversão do ônus da prova).',
      'Negativação indevida pode gerar indenização por dano moral, que o STJ considera presumido nesses casos.',
    ],
    passos: [
      'Registre um Boletim de Ocorrência (pode ser online) informando possível fraude.',
      'Peça ao credor, por escrito, o contrato e os comprovantes da dívida.',
      'Conteste direto no órgão (Serasa/SPC), que é obrigado a analisar.',
      'Registre reclamação no consumidor.gov.br anexando o B.O.',
      'Sem solução: Procon ou Juizado Especial Cível.',
    ],
  },
  {
    id: 'valor_errado',
    titulo: 'O valor está errado ou já paguei',
    pergunta: 'A dívida existe, mas o valor está errado ou você já quitou?',
    direitos: [
      'Depois que a dívida é paga, o credor tem 5 dias úteis para pedir a retirada do seu nome (STJ, Súmula 548).',
      'Cobrança de valor indevido pago pode ser devolvida em dobro (CDC art. 42, parágrafo único).',
    ],
    passos: [
      'Junte os comprovantes de pagamento.',
      'Peça a correção ou baixa ao credor, guardando protocolo.',
      'Passados 5 dias úteis sem baixa: reclame no consumidor.gov.br e no Procon.',
      'Persistindo: Juizado Especial Cível (pode pedir a retirada urgente por liminar).',
    ],
  },
  {
    id: 'prescrita',
    titulo: 'A dívida tem mais de 5 anos',
    pergunta: 'O vencimento original foi há mais de 5 anos?',
    direitos: [
      'O nome não pode ficar negativado por mais de 5 anos (CDC art. 43 §1º; STJ, Súmula 323).',
      'Após 5 anos, dívidas de contratos em geral prescrevem para cobrança judicial (Código Civil, art. 206 §5º, I). A dívida não some, mas não pode mais ser cobrada na Justiça.',
      'A empresa não pode usar dívida prescrita para "derrubar" seu score nem cobrar de forma abusiva (CDC art. 42).',
    ],
    passos: [
      'Confira a data de vencimento original (e não a data da negativação).',
      'Peça ao órgão (Serasa/SPC) a exclusão pelo prazo de 5 anos.',
      'Cuidado: fechar um novo acordo pode gerar uma nova dívida com novo prazo. Avalie antes de assinar.',
      'Se continuar negativado: consumidor.gov.br, Procon ou Juizado.',
    ],
  },
  {
    id: 'sem_aviso',
    titulo: 'Fui negativado sem aviso',
    pergunta: 'Você não recebeu nenhuma comunicação antes de ser negativado?',
    direitos: [
      'O órgão é obrigado a avisar o consumidor por escrito antes de negativar (CDC art. 43 §2º; STJ, Súmula 359).',
      'Se já existia outra negativação legítima, a falta de aviso nesta não gera dano moral (STJ, Súmula 385), mas ela ainda pode ser cancelada.',
    ],
    passos: [
      'Peça ao órgão o comprovante de envio da notificação.',
      'Sem comprovante: peça o cancelamento do registro.',
      'Reclamação no consumidor.gov.br e no Procon. Em último caso, o Juizado.',
    ],
  },
];

export function modeloReclamacao(p: Pendencia, situacao: Situacao, nome: string): string {
  const limite = formatarData(somarAnos(p.vencimento, 5));
  const valor = p.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const linhas = [
    `À ${p.credor} / ${p.orgao}`,
    '',
    `Assunto: ${situacao.titulo}: solicitação de providências`,
    '',
    `Eu, ${nome || '[SEU NOME COMPLETO]'}, CPF [SEU CPF], venho informar que consta em meu nome um registro no ${p.orgao}, em favor de ${p.credor}, no valor de ${valor}, com vencimento original em ${formatarData(p.vencimento)}.`,
    '',
  ];
  switch (situacao.id) {
    case 'desconhecida':
      linhas.push('Não reconheço essa dívida e não firmei qualquer contrato que a origine. Solicito, com base no art. 6º, VIII do CDC, a apresentação do contrato e dos documentos que comprovem a contratação, e a imediata exclusão do meu nome dos cadastros de inadimplentes até a comprovação. Segue anexo o Boletim de Ocorrência.');
      break;
    case 'valor_errado':
      linhas.push('O débito já foi quitado ou o valor cobrado está incorreto, conforme comprovantes anexos. Conforme a Súmula 548 do STJ, solicito a baixa do registro no prazo de 5 dias úteis e a correção do valor, reservando-me o direito à devolução em dobro do que foi cobrado indevidamente (art. 42, parágrafo único, do CDC).');
      break;
    case 'prescrita':
      linhas.push(`Conforme o art. 43, §1º do CDC e a Súmula 323 do STJ, o registro negativo não pode permanecer por mais de 5 anos. O prazo encerrou em ${limite}. Solicito a exclusão imediata do registro.`);
      break;
    case 'sem_aviso':
      linhas.push('Não recebi a notificação prévia obrigatória (art. 43, §2º do CDC; Súmula 359 do STJ). Solicito a apresentação do comprovante de envio ou, na sua ausência, o cancelamento do registro.');
      break;
  }
  linhas.push('', 'Aguardo resposta por escrito no prazo de 10 dias.', '', `${new Date().toLocaleDateString('pt-BR')}`, nome || '[SEU NOME]');
  return linhas.join('\n');
}
